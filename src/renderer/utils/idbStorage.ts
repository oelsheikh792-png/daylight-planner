import type { SurahReaderData } from '@shared/types';

const DB_NAME = 'daylight_life_os_idb_v1';
const DB_VERSION = 1;
const STORE_DOCS = 'academic_docs';
const STORE_QURAN = 'quran_surahs';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB strict security limit

export interface StoredDocRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  uploadedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_QURAN)) {
        db.createObjectStore(STORE_QURAN, { keyPath: 'surahNumber' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

/**
 * Security-hardened upload validator (Phase 9C):
 * - Enforces 15 MB ceiling (prevents memory exhaustion / DoS)
 * - Blocks SVG, HTML, JS, executables, and embedded scripts (prevents XSS)
 * - Verifies actual file Magic Bytes against claimed MIME type (prevents MIME spoofing)
 */
export async function validateUploadedDocument(
  file: File
): Promise<{ ok: true; verifiedMime: string } | { ok: false; reason: string }> {
  if (!file || file.size === 0) {
    return { ok: false, reason: 'File is empty.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'File exceeds the 15 MB security limit.' };
  }

  const lowerName = file.name.toLowerCase();
  if (
    lowerName.includes('\0') ||
    /\.(svg|svgz|html|htm|xhtml|js|mjs|cjs|exe|bat|cmd|ps1|sh|php|jsp)$/i.test(lowerName)
  ) {
    return {
      ok: false,
      reason: 'Active script, HTML, SVG, and executable files are blocked for security.',
    };
  }

  const headerBuf = await file.slice(0, 512).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);

  // 1. PDF Magic Bytes: %PDF- (0x25 0x50 0x44 0x46 0x2D)
  const isPdfMagic =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  // 2. PNG Magic Bytes: 89 50 4E 47 0D 0A 1A 0A
  const isPngMagic =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  // 3. JPEG Magic Bytes: FF D8 FF
  const isJpegMagic =
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  // 4. WebP Magic Bytes: RIFF....WEBP
  const isWebpMagic =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (isPdfMagic) {
    if (file.type && file.type !== 'application/pdf' && !lowerName.endsWith('.pdf')) {
      return { ok: false, reason: 'MIME mismatch: binary PDF header does not match file extension.' };
    }
    return { ok: true, verifiedMime: 'application/pdf' };
  }

  if (isPngMagic) {
    if (file.type && !file.type.startsWith('image/png') && !lowerName.endsWith('.png')) {
      return { ok: false, reason: 'MIME mismatch: PNG header does not match claimed file type.' };
    }
    return { ok: true, verifiedMime: 'image/png' };
  }

  if (isJpegMagic) {
    if (file.type && !file.type.startsWith('image/jpeg') && !/\.(jpe?g)$/i.test(lowerName)) {
      return { ok: false, reason: 'MIME mismatch: JPEG header does not match claimed file type.' };
    }
    return { ok: true, verifiedMime: 'image/jpeg' };
  }

  if (isWebpMagic) {
    if (file.type && !file.type.startsWith('image/webp') && !lowerName.endsWith('.webp')) {
      return { ok: false, reason: 'MIME mismatch: WebP header does not match claimed file type.' };
    }
    return { ok: true, verifiedMime: 'image/webp' };
  }

  // 5. Plain UTF-8 schedule text (.txt, .csv, .ics) — verify no binary NULs or HTML/SVG script tags
  if (/\.(txt|csv|ics)$/i.test(lowerName)) {
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] === 0x00) {
        return { ok: false, reason: 'Binary data disguised as a text file was rejected.' };
      }
    }
    const sampleText = new TextDecoder('utf-8', { fatal: false }).decode(bytes).toLowerCase();
    if (sampleText.includes('<script') || sampleText.includes('<svg') || sampleText.includes('<!doctype html')) {
      return { ok: false, reason: 'HTML/SVG markup inside text upload was rejected.' };
    }
    return { ok: true, verifiedMime: 'text/plain' };
  }

  return {
    ok: false,
    reason: 'Unsupported or spoofed file format. Upload PDF, PNG, JPG, WebP, TXT, CSV, or ICS.',
  };
}

export async function saveAcademicDocBlob(record: StoredDocRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readwrite');
    tx.objectStore(STORE_DOCS).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Could not store document.'));
    };
  });
}

export async function getAcademicDocBlob(id: string): Promise<StoredDocRecord | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DOCS, 'readonly');
      const req = tx.objectStore(STORE_DOCS).get(id);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredDocRecord | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteAcademicDocBlob(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_DOCS, 'readwrite');
      tx.objectStore(STORE_DOCS).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    /* ignore */
  }
}

export async function clearAllIdbData(): Promise<void> {
  try {
    if (typeof indexedDB !== 'undefined') {
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    }
  } catch {
    /* ignore */
  }
}

export async function cacheSurahInIdb(surah: SurahReaderData): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_QURAN, 'readwrite');
      tx.objectStore(STORE_QURAN).put(surah);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    /* ignore */
  }
}

export async function readCachedSurahFromIdb(surahNumber: number): Promise<SurahReaderData | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_QURAN, 'readonly');
      const req = tx.objectStore(STORE_QURAN).get(surahNumber);
      req.onsuccess = () => {
        db.close();
        const val = req.result as SurahReaderData | undefined;
        resolve(val ? { ...val, source: 'cached' } : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function listAllCachedSurahsFromIdb(): Promise<SurahReaderData[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_QURAN, 'readonly');
      const req = tx.objectStore(STORE_QURAN).getAll();
      req.onsuccess = () => {
        db.close();
        resolve((req.result as SurahReaderData[]) ?? []);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

/**
 * Authenticated Web Crypto encryption at rest (PBKDF2-SHA256 210,000 iterations + AES-GCM-256)
 * for sensitive browser backups or passphrase-protected local vaults (Phase 9E).
 */
export interface WebEncryptedEnvelope {
  format: 'daylight-webcrypto-v1';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ctB64: string;
}

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesGcmKey(passphrase: string, salt: Uint8Array, iterations = 210_000): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJsonWebCrypto(data: unknown, passphrase: string): Promise<WebEncryptedEnvelope> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Encryption passphrase must be at least 8 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 210_000;
  const key = await deriveAesGcmKey(passphrase, salt, iterations);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plain
  );
  return {
    format: 'daylight-webcrypto-v1',
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltB64: bytesToB64(salt),
    ivB64: bytesToB64(iv),
    ctB64: bytesToB64(new Uint8Array(ctBuf)),
  };
}

export async function decryptJsonWebCrypto<T>(envelope: WebEncryptedEnvelope, passphrase: string): Promise<T> {
  if (envelope?.format !== 'daylight-webcrypto-v1') {
    throw new Error('Invalid encrypted vault format.');
  }
  const salt = b64ToBytes(envelope.saltB64);
  const iv = b64ToBytes(envelope.ivB64);
  const ct = b64ToBytes(envelope.ctB64);
  const key = await deriveAesGcmKey(passphrase, salt, envelope.iterations || 210_000);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ct as unknown as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plainBuf)) as T;
}
