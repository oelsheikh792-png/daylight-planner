import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AuthMeta {
  version: 1;
  saltHex: string;
  passwordHashHex: string;
  wrappedDekByPassword: EncryptedBlob;
  hasPin: boolean;
  pinSaltHex?: string;
  pinHashHex?: string;
  wrappedDekByPin?: EncryptedBlob;
  failedAttempts: number;
  lockedUntil: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface EncryptedBlob {
  ivHex: string;
  tagHex: string;
  dataHex: string;
}

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LEN = 32;

function deriveKey(secret: string, saltHex: string): Buffer {
  return crypto.scryptSync(secret, Buffer.from(saltHex, 'hex'), KEY_LEN, SCRYPT_PARAMS);
}

export function encryptBuffer(plain: Buffer, key: Buffer): EncryptedBlob {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ivHex: iv.toString('hex'),
    tagHex: tag.toString('hex'),
    dataHex: encrypted.toString('hex'),
  };
}

export function decryptBuffer(blob: EncryptedBlob, key: Buffer): Buffer {
  const iv = Buffer.from(blob.ivHex, 'hex');
  const tag = Buffer.from(blob.tagHex, 'hex');
  const data = Buffer.from(blob.dataHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

function constantTimeMatchHex(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hashVerifier(derivedKey: Buffer): string {
  return crypto.createHash('sha256').update(derivedKey).update('daylight-verifier-v1').digest('hex');
}

export function atomicWriteJson(filePath: string, obj: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const content = JSON.stringify(obj, null, 2);
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, filePath);
}

export function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export class SecurityManager {
  private readonly authPath: string;
  private meta: AuthMeta | null = null;
  private dek: Buffer | null = null;

  constructor(private readonly dataDir: string) {
    this.authPath = path.join(dataDir, 'auth.json');
    fs.mkdirSync(dataDir, { recursive: true });
    this.loadMeta();
  }

  private loadMeta(): void {
    if (!fs.existsSync(this.authPath)) {
      this.meta = null;
      return;
    }
    try {
      const raw = fs.readFileSync(this.authPath, 'utf8');
      this.meta = JSON.parse(raw) as AuthMeta;
    } catch {
      this.meta = null;
    }
  }

  private saveMeta(): void {
    if (!this.meta) return;
    atomicWriteJson(this.authPath, this.meta);
  }

  isInitialized(): boolean {
    return this.meta !== null;
  }

  isUnlocked(): boolean {
    return this.dek !== null;
  }

  getStatus(autoLockMinutes: number) {
    const lockedUntil =
      this.meta?.lockedUntil && this.meta.lockedUntil > Date.now()
        ? this.meta.lockedUntil
        : null;
    return {
      initialized: this.isInitialized(),
      unlocked: this.isUnlocked(),
      hasPin: Boolean(this.meta?.hasPin),
      lockedUntil,
      failedAttempts: this.meta?.failedAttempts ?? 0,
      autoLockMinutes,
    };
  }

  setup(password: string, pin?: string): void {
    if (this.isInitialized()) {
      throw new Error('Vault is already initialized.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const dek = crypto.randomBytes(KEY_LEN);
    const saltHex = crypto.randomBytes(32).toString('hex');
    const pwKey = deriveKey(password, saltHex);

    const meta: AuthMeta = {
      version: 1,
      saltHex,
      passwordHashHex: hashVerifier(pwKey),
      wrappedDekByPassword: encryptBuffer(dek, pwKey),
      hasPin: false,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    if (pin && /^\d{4,6}$/.test(pin)) {
      const pinSaltHex = crypto.randomBytes(32).toString('hex');
      const pinKey = deriveKey(`pin:${pin}`, pinSaltHex);
      meta.hasPin = true;
      meta.pinSaltHex = pinSaltHex;
      meta.pinHashHex = hashVerifier(pinKey);
      meta.wrappedDekByPin = encryptBuffer(dek, pinKey);
    }

    this.meta = meta;
    this.dek = dek;
    this.saveMeta();
  }

  private recordFailure(): never {
    if (!this.meta) throw new Error('Vault not initialized.');
    this.meta.failedAttempts = (this.meta.failedAttempts || 0) + 1;
    // Rate-limit after 5 wrong attempts: 30s -> 2m -> 5m exponential backoff
    if (this.meta.failedAttempts >= 5) {
      const exponent = Math.min(3, this.meta.failedAttempts - 5);
      const waitMs = 30_000 * Math.pow(2, exponent);
      this.meta.lockedUntil = Date.now() + waitMs;
    }
    this.meta.updatedAt = Date.now();
    this.saveMeta();
    const msg = this.meta.lockedUntil && this.meta.lockedUntil > Date.now()
      ? `Too many attempts. Locked for ${Math.ceil((this.meta.lockedUntil - Date.now()) / 1000)}s.`
      : 'Incorrect credentials.';
    throw new Error(msg);
  }

  private checkLockout(): void {
    if (this.meta?.lockedUntil && this.meta.lockedUntil > Date.now()) {
      const secs = Math.ceil((this.meta.lockedUntil - Date.now()) / 1000);
      throw new Error(`Too many attempts. Try again in ${secs}s.`);
    }
  }

  unlockWithPassword(password: string): boolean {
    if (!this.meta) throw new Error('Vault not initialized.');
    this.checkLockout();
    const pwKey = deriveKey(password, this.meta.saltHex);
    if (!constantTimeMatchHex(hashVerifier(pwKey), this.meta.passwordHashHex)) {
      this.recordFailure();
    }
    this.dek = decryptBuffer(this.meta.wrappedDekByPassword, pwKey);
    this.meta.failedAttempts = 0;
    this.meta.lockedUntil = null;
    this.saveMeta();
    return true;
  }

  unlockWithPin(pin: string): boolean {
    if (!this.meta) throw new Error('Vault not initialized.');
    if (!this.meta.hasPin || !this.meta.pinSaltHex || !this.meta.pinHashHex || !this.meta.wrappedDekByPin) {
      throw new Error('Quick PIN is not configured.');
    }
    this.checkLockout();
    const pinKey = deriveKey(`pin:${pin}`, this.meta.pinSaltHex);
    if (!constantTimeMatchHex(hashVerifier(pinKey), this.meta.pinHashHex)) {
      this.recordFailure();
    }
    this.dek = decryptBuffer(this.meta.wrappedDekByPin, pinKey);
    this.meta.failedAttempts = 0;
    this.meta.lockedUntil = null;
    this.saveMeta();
    return true;
  }

  lock(): void {
    if (this.dek) {
      this.dek.fill(0);
    }
    this.dek = null;
  }

  requireKey(): Buffer {
    if (!this.dek) throw new Error('Vault is locked.');
    return this.dek;
  }

  changePassword(currentPassword: string, newPassword: string): void {
    if (!this.meta || !this.dek) throw new Error('Vault is locked.');
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    const oldKey = deriveKey(currentPassword, this.meta.saltHex);
    if (!constantTimeMatchHex(hashVerifier(oldKey), this.meta.passwordHashHex)) {
      throw new Error('Current password is incorrect.');
    }
    const newSaltHex = crypto.randomBytes(32).toString('hex');
    const newKey = deriveKey(newPassword, newSaltHex);
    this.meta.saltHex = newSaltHex;
    this.meta.passwordHashHex = hashVerifier(newKey);
    this.meta.wrappedDekByPassword = encryptBuffer(this.dek, newKey);
    this.meta.updatedAt = Date.now();
    this.saveMeta();
  }

  setPin(currentPassword: string, pin: string | null): void {
    if (!this.meta || !this.dek) throw new Error('Vault is locked.');
    const pwKey = deriveKey(currentPassword, this.meta.saltHex);
    if (!constantTimeMatchHex(hashVerifier(pwKey), this.meta.passwordHashHex)) {
      throw new Error('Master password is incorrect.');
    }
    if (!pin) {
      this.meta.hasPin = false;
      delete this.meta.pinSaltHex;
      delete this.meta.pinHashHex;
      delete this.meta.wrappedDekByPin;
    } else {
      if (!/^\d{4,6}$/.test(pin)) {
        throw new Error('PIN must be 4 to 6 digits.');
      }
      const pinSaltHex = crypto.randomBytes(32).toString('hex');
      const pinKey = deriveKey(`pin:${pin}`, pinSaltHex);
      this.meta.hasPin = true;
      this.meta.pinSaltHex = pinSaltHex;
      this.meta.pinHashHex = hashVerifier(pinKey);
      this.meta.wrappedDekByPin = encryptBuffer(this.dek, pinKey);
    }
    this.meta.updatedAt = Date.now();
    this.saveMeta();
  }

  encryptJson(obj: unknown): EncryptedBlob {
    const key = this.requireKey();
    return encryptBuffer(Buffer.from(JSON.stringify(obj), 'utf8'), key);
  }

  decryptJson<T>(blob: EncryptedBlob): T {
    const key = this.requireKey();
    const buf = decryptBuffer(blob, key);
    return JSON.parse(buf.toString('utf8')) as T;
  }

  exportWithPassphrase(obj: unknown, passphrase: string): string {
    const saltHex = crypto.randomBytes(32).toString('hex');
    const key = deriveKey(passphrase, saltHex);
    const blob = encryptBuffer(Buffer.from(JSON.stringify(obj), 'utf8'), key);
    return JSON.stringify({ format: 'daylight-backup-v1', saltHex, blob, exportedAt: Date.now() }, null, 2);
  }

  importWithPassphrase<T>(raw: string, passphrase: string): T {
    const parsed = JSON.parse(raw) as { format?: string; saltHex?: string; blob?: EncryptedBlob };
    if (parsed.format !== 'daylight-backup-v1' || !parsed.saltHex || !parsed.blob) {
      throw new Error('Invalid backup file format.');
    }
    const key = deriveKey(passphrase, parsed.saltHex);
    const buf = decryptBuffer(parsed.blob, key);
    return JSON.parse(buf.toString('utf8')) as T;
  }
}
